<section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Upgrade Your Account</h1>
            <p> Enjoy Unlimited Access to all resources and increased calls per minute </p>
          </div>
        </div>
      </div>
    </section>
    <section class="probootstrap-section probootstrap-bg-white">
      <div class="container">
        <div class="row">
          <div class="col-sm-5 col-xs-12 probootstrap-animate" data-animate-effect="fadeIn">
            <article class="card">
              <form class="probootstrap-form" method="POST">
                <script src="https://api.ravepay.co/flwv3-pug/getpaidx/api/flwpbf-inline.js"></script>
                <div class="form-group">
                  <label>Please Choose Your Billing Plan</label>
                  <select id="bplan" onchange="calcBplan()" required class="form-control">
                    <option>Please Select Plan</option>
                    <!-- <option value="2937"> Standard Trial @N10.99 </option> -->
                    <option value="2932"> Standard Monthly @ &#163;49.99 </option>
                    <option value="2933"> Standard Yearly @ &#163;499.99 </option>
                    <option value="2934"> Premium Monthly @ &#163;99.99 </option>
                    <option value="2935"> Premium Yearly @ &#163;999.99</option>
                  </select>
                </div>
                <div class="form-group col-sm-12">
                  <button type="button" class="btn btn-primary" onClick="payWithRave()">Pay Now</button>
                </div>
              </form>
                  <script>
                    const API_publicKey = "FLWPUBK-24bf97d1f84bb06694e82be2623e6fee-X";
 // const API_publicKey = "FLWPUBK-24bf97d1f84bb06694e82be2623e6fee-X";

                    function calcBplan(){
                    var plan = $("#bplan").val();
                    var planAmt = 0;
                   
                    if (plan==='2932'){
                      planAmt = 49.99;
                      metaname = "Standard Monthly";
                      metavalue = "30 Days";
                    }
                    if (plan==='2933'){
                      planAmt = 449.99;
                      metavalue = "365 Days";
                      metaname = "Standard Yearly";
                    }
                    if (plan==='2934'){
                      metavalue = "30 Days";
                      metaname = "Premium Monthly";
                      planAmt = 99.99;
                    }
                    if (plan==='2935'){
                      metavalue = "365 Days";
                      metaname = "Premium Yearly";
                      planAmt = 999.99;
                    }
                     if (plan==='2937'){
                      metavalue = "7 Days";
                      metaname = "Test Weekly";
                      planAmt = 10.99;
                    }
                    return [planAmt, metaname, metavalue, plan];
                }

                      function payWithRave() {
                          var plan = calcBplan()[0];
                          var tref = "<?=$trx_ref?>";
                          var user = <?=$user->user_id?>;
                          var ddata = "";
                          // alert("plan: "+plan+" User: "+user+" tref: "+tref);
                          $.post("start_payment", {amt: plan , trx: tref, userid: user},
                              function(data)
                              {          
                                // alert(data);
                              if(data =='true'){ 
                                  var x = getpaidSetup({
                                  PBFPubKey: API_publicKey,
                                  customer_email: "<?=$user->user_email?>",
                                  $custname: "<?=$user->user_name?>", 
                                  amount: calcBplan()[0],
                                  customer_phone: "234099940409",
                                  currency: "GBP",
                                  payment_method: "both",
                                  txref: "<?=$trx_ref?>",
                                  payment_plan: calcBplan()[3],
                                  meta: [{
                                      metaname: calcBplan()[1],
                                      metavalue: calcBplan()[2]
                                  }],
                                  onclose: function() {},
                                  callback: function(response) {
                                      var txref = response.tx.txRef; // collect flwRef returned and pass to a           server page to complete status check.
                                      console.log("This is the response returned after a charge", response);
                                      if (
                                          response.tx.chargeResponseCode == "00" ||
                                          response.tx.chargeResponseCode == "0"
                                      ) {
                                          // redirect to a success page
                                        var txref = response.tx.txRef;
                                        var fwref = response.tx.flwRef;
                                        var planAmnt = calcBplan();
                                        window.location = "payment_done?txref="+txref;
                                      } else {
                                          // redirect to a failure page.
                                          // window.location = 'profile';
                                          alert("We could not charge your account")
                                      }
                                      x.close(); // use this to close the modal immediately after payment.
                                          }
                                      });
                                   } 
                                else{
                               $("#errorzz").html(data);  
                                alert(JSON.stringify(data));
                              }           
                         }); 
                      }
                  </script>
            </article> <!-- card.// -->

          </div> 
          </div>
        </div>
      </div>
    </section>
  