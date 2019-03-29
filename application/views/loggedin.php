<!doctype html>
<html lang="en">
  <head>
    <!-- Required meta tags -->
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">

    <!-- Bootstrap CSS -->
    <link rel="stylesheet" href="<?php echo base_url()?>assets/css/bootstrap.min.css" >
<link rel='stylesheet prefetch' href='https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.6.2/css/font-awesome.min.css'>
    <link rel="stylesheet" type="text/css" href="<?php echo base_url()?>assets/main.css">
<link href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:400,600,700,300' rel='stylesheet' type='text/css'>

    <title>Quick CV | Chat to create your CV!</title>
  </head>
  <body>
<div class="jumbotron m-0 p-0 bg-transparent">
    <div class="row m-0 p-0 position-relative">
      <div class="col-12 p-0 m-0 position-absolute" style="right: 0px;">
      <div class="card border-0 rounded" id="frame">

       <div class="card-header p-1 bg-light border border-top-0 border-left-0 border-right-0" style="color: rgba(96, 125, 139,1.0);">
        
        <img class="rounded float-left" style="width: 50px; height: 50px;" src="<?php echo base_url()?>assets/imgs/cvdroid.png" />
        
        <h6 class="float-left" style="margin: 0px; margin-left: 10px;">
          <a href="<?php echo base_url()?>" > Quick CV</a> <br>
          <small> Lets's Chat and I will Make you a CV</small>
        </h6>
           <h6 class="float-right" style="top:5px; position: absolute; float: right; right:55px">
            <a href="#" onclick="about()" style="margin-right: 5px"> About</a> 
            <a href="#" onclick="pricing()" style="margin-right: 5px"> Pricing</a> 
            <a href="#" onclick="contact()" style="float-right"> Contact</a> 
            <!-- <i class="fa fa-send text-primary" title="Quick Quick CV" aria-hidden="true"></i>              -->
          </h6>
        
          
          <div class="dropdown show">

            <a id="dropdownMenuLink" data-toggle="dropdown" class="btn btn-sm float-right text-secondary" role="button"><h5><i class="fa fa-ellipsis-h" title="Ayarlar!" aria-hidden="true"></i>&nbsp;</h5>
            </a>

          <div class="dropdown-menu dropdown-menu-right border p-0" aria-labelledby="dropdownMenuLink">
            
            <a class="dropdown-item p-2 text-secondary" href="#" onclick="profile()"> <i class="fa fa-user m-1" aria-hidden="true"></i> Profile 
            </a>
            <hr class="my-1"></hr>
            <a class="dropdown-item p-2 text-secondary" href="#" onclick="logout()"> <i class="fa fa-trash m-1" aria-hidden="true"></i> Delete 
            </a>

          </div>
          </div>
          
       </div>
      
        <div class="card messages bg-sohbet border-0 m-0 p-0" style="height: 100vh;">
          <div id="sohbet" class="card border-0 m-0 p-0 position-relative bg-transparent" style="overflow-y: auto; height: 100vh;">
           
            <?php if(!$this->session->loggedin){ 
              $nextUrl = "signin"; ?>

            <div class="sent p-2 m-0 position-relative" data-is="Sophia">
          
              <p class="float-left sohbet2"> Welcome to Quick CV, am Sophie; am here to help you create your awesome CV/Resume! </p>
              
            </div>

            <div class="sent p-2 m-0 position-relative" data-is="Sophia">
            
              <p class="float-left sohbet2"> I will ask you a few questions, just reply me correctly and your CV/Resume will be ready as soon as we are done. Please avoid using short-hand as I will not edit or correct anything you send. </p>
              
            </div>


            <div class="sent p-2 m-0 position-relative" data-is="Sophia">
            
              <p class="float-left sohbet2"> Please enter your email address let me check if I have your records.</p>
              
            </div>
          <?php  } else {
          $nextUrl ="create_new_cv" ?>
        
          
          
          <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
            <p class="float-left sohbet2"> 🙋 <br>Welcome back <?=$_SESSION['uname']?>, give me a minute let me pull up your CVs </p>
            
          </div>
          <?php if($cvs->num_rows()>0){ ?>

          <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2"> 👍 </p>
            
          </div>
          <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2"> I found <?=$cvs->num_rows()?> CVs in your account </p>
            
          </div>


          <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2"> Reply with 'Edit' (without quotes) if you want to edit a CV.</p>
            
          </div>

          <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2 "> Reply with 'New' (without quotes) if you want to create a new CV</p>
            
          </div>

           <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2 "> If you want to preview/download your existing CVs reply with 'preview' </p>
            
          </div>
        <?php } else { ?>

          <div class="sent p-2 m-0 position-relative" data-is="Sophia  - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2"> 🙆 <br> I did not find any CV in your account </p>
            
          </div>

          <div class="sent p-2 m-0 position-relative" data-is="Sophia - <?php echo date('h:iA')?>">
          
            <p class="float-left sohbet2"> Reply with 'New' (without quotes) if you want to create a new CV</p>
          <?php } ?>
          
          </div>

        <?php } ?>
        </div>

        <div class="w-100 card-footer p-0 bg-light border border-bottom-0 border-left-0 border-right-0">
        
          <form class="m-0 p-0" action="" method="POST" autocomplete="off" id="msgForm">
    
            <div class="row m-0 p-0">
            <div class="col-9 m-0 p-1">
            
              <input id="message" class="mw-100 border rounded form-control" type="text" name="message" title="Type a message..." placeholder="Type a message..." >
              <input type="hidden" value="<?php echo $nextUrl ?>" id="nextUrl">
              
            </div>
            <div class="col-3 m-0 p-1">
            
              <button class="submit btn btn-outline-secondary rounded border w-100" title="Submit!" style="padding-right: 16px;"><i class="fa fa-paper-plane" aria-hidden="true"></i></button>
                  
            </div>
            </div>
        
        </form>
          
        </div>

      </div>
      </div>
      
    </div>
    </div>

    <script src="<?php echo base_url()?>assets/js/jquery.min.js"></script>
      <script src="<?php echo base_url()?>assets/js/popper.min.js" ></script>
      <script src="<?php echo base_url()?>assets/js/bootstrap.min.js" ></script>
      <script src="<?php echo base_url()?>assets/scripts.js"></script>   
      <script src="<?php echo base_url()?>assets/js/puymodals.js"></script>   
      <script src="<?php echo base_url()?>assets/js/timModals.js"></script>   
      <script type="text/javascript">
        $("#sohbet").animate({ scrollTop: $(document).height() }, "fast");


function newMessage() {
  message = $("#message").val();
  nextUrl = $("#nextUrl").val();
  if($.trim(message) == '') {
    return false;
  }

  $('<div class="replies p-2 m-0 position-relative" data-is="You - '+getChatTime()+'"><p class="float-right">' + message + ' </p></div>').appendTo($('#sohbet'));
  $('#message').val(null);
  // $("#sohbet").animate({ scrollTop: $(document).height() }, "fast");
// $("#msgForm").on('submit',(function(e) {

   $.post(nextUrl,
        {message: message})

        .done(function(data){
        // console.log(data);
              // alert(data);
              var dat = JSON.parse(data)
              // alert(dat.nextUrl);
              var feedback = dat.feedback;           
        for (var i in feedback) {
             $('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">' + feedback[i] + ' </p></div>').appendTo($('#sohbet'));
        };
         // if(dat.preview_link !==null){
         //      var did1 = "preview_cv/"+dat.preview_link;
         //      $('#prevWindow').attr("href", did1);  
         //     }
              $('#nextUrl').val(dat.nextUrl);
          $("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
          $("#loader").hide();
      })

      .fail(function(data){
              // alert(data);
             $('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2"> Am having some issues connecting to my server, please ensure you have an active connection </p></div>').appendTo($('#sohbet'));
          $("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
          $("#loader").hide();
            });
  };

  $('.submit').click(function() {
        $("#loader").show();
    newMessage();
    return false;
  });

  $(window).on('keydown', function(e) {
    if (e.which == 13) {
          $("#loader").show();
      newMessage();
      return false;
    }
  });
  function getChatTime(){
  var date = new Date();
    var hours = date.getHours();
    var minutes = date.getMinutes();
    var ampm = hours >= 12 ? 'PM' :'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    minutes = minutes < 10 ? '0'+minutes : minutes;
    var strTime = hours + ':' + minutes + ' ' + ampm;
    return strTime;
  }

  $('.frmit').click(function() {
    var did = $(this).attr("href"); // Get current url
    alert(did);

    $('#prevWindow').attr("src", did);  
  // document.getElementById("prevWindow").src = did;

    });
  function pricing(){
    timModal({title:'Pricing',loadPage:'pricing'});
  }  
  function about(){
    timModal({title:'About QuickCV',loadPage:'about'});
  }  
  function contact(){
    timModal({title:'Contact Me',loadPage:'contact'});
  }   
  function donate(){
    timModal({title:'Donate to QuickCV',loadPage:'donate'});
  }
   function upgrade(){
    timModal({title:'Upgrade Your Account',loadPage:'upgrade'});
  }

  function profile(){
    timModal({title:'Your Profile On QuickCV',loadPage:'dashboard'});
  }

      </script>
<div id='loader' style='display: none; top: 30%'>
  <img src='<?php base_url()?>assets/imgs/ajax-loader.gif' width='132px' height='132px'>
</div>

  </body>

</html>