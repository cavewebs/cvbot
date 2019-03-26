<section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <p> I created QuickCV as a hobby project, the donation will help me cover the cost of server hosting and data. If you want to pay for access instead, you can disregard the donation and <a href="#" onclick="upgrade()"> pay for a subscription here instead </a>.  </p>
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
                  <label>Enter amount to donate (in &#163; GBP)</label>
                  <input id="bplan" type="integer" onchange="calcBplan()" max="100" min="1" placeholder="e.g 10.00" required class="form-control">
                   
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
                      var metavalue = "Donation";
                     var  metaname = "Donation";
                     var planAmt = (plan * 450);
                    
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
                                  currency: "NGN",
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
  