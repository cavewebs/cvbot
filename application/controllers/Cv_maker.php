<?php

defined('BASEPATH') OR exit('No direct script access allowed');


class Cv_maker extends Index {

	public function __construct() {
    parent::__construct();
    $this->load->model('Main_model');
    $this->load->model('Cv_maker_model');
  }

  public function create_new_cv_post() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $chat_msg = $this->input->post('message', true);
    if($_SESSION['demail']){
      if(strtolower($chat_msg) =='new'){

      }else{
        $this->edit_cv_post($_SESSION['email'], $chat_msg);
      }
    }else{
      $data = array(
          "feedback"=>[
            "a"=>"Unfortunately, am unable to identify you, please what's your email address?"
          ],
          "nextUrl"=>"signin");   
         echo json_encode($data);
    }
  }

	public function signin() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $email = $this->input->post('message', true);
    $session_email = array('demail'=>$email);
    $this->session->set_userdata($session_email);
    $this->form_validation->set_rules('message', 'Email', 'valid_email|required');
    if ($this->form_validation->run() === FALSE)
      {   
        $data = array(
          "feedback"=>[
            "a"=>"Oh oh, that does not look like an email to me, wanna try again?"
          ],
          "nextUrl"=>"signin");   
         echo json_encode($data);
      }
      else {
          $email = $this->input->post('message', true);
          // $password = hash('ripemd128', $this->input->post('siPswd', true));

          $query = $this->db->get_where('users', array('user_email' => $email));

          $result = $query->result();

          if($result) {
            $this->session->set_userdata(array('demail'=>$email,'uname'=>$result->user_name));
            $cvs = $this->Main_model->list_cvs($_SESSION['demail']);
            if($cvs->num_rows()>0){
              $feedback[] = [
              "s"=>"Welcome back '$this->session->uname'", 
              "b" => "Give me a minute let me pull up your CVs", 
              "c" => "I found '$cvs->num_rows()' CVs in your account",
              "d" => "Just click/tap on any of them if you want to edit it",
              "e" => "Reply with 'New' (without quotes) if you want to create a new CV"];
              foreach($cvs as $i => $cv){
                $cv_details = $cv->uc_title.' created_on '.date('d/m/Y h:ia', $cv->uc_date_created).' last modified '.date('d/m/Y h:ia', $cv->uc_date_created);
                $feedback[] = [$i=>$cv_details ,
                "preview"=>"<a href='".base_url()."'user_cv_preview'> Preview </a>",
                "Edit"=>"<a id='".$cv->uc_id."' onclick='editCV()'> Edit </a>"];
               }//end for each cv
              $data = array("feedback"=>$feedback,
              "nextUrl"=>"create_new_cv"
            );
          
            }
            else{
              $data = array("feedback"=>[
                "s"=>"Welcome back '$this->session->uname'", 
                "b" => "Just a Minute let me pull up your CVs", 
                "c" => "I found no _cvs in your account",
                "e" => "Reply with 'New' (without quotes) if you would like to create a new CV"],
             "nextUrl"=>"create_new_cv"
              );
            }
            echo  json_encode($data);
        } 
          else { 
            $data = array("feedback"=>[
              "s"=>"Looks like your first time here huh, cos the email '$email' is not in my records.", 
              "b" => "If you made a mistake entering the email address simply reply with the correct email.", 
              "c" => "If this is your first time or you want to create a new account, simply reply with 'yes' (without quotes) and I will create a new account for you. "],
              "nextUrl"=>"register"
            );
            echo  json_encode($data);
          }
        }
      }

    public function name_get() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $this->load->helper('string');
    $this->load->library('email');
    $this->load->library('user_agent');  
    $uname = $this->input->post('message', true);
    $session_name = array('uname'=>$uname);
    $this->session->set_userdata($session_name);
    $this->form_validation->set_rules('message', 'Name', 'trim|required');
	  if ($this->form_validation->run() === FALSE)
	    {   
        $data = array(
          "feedback"=>[
            "a"=>"Oh oh, that does not look like a name to me, wanna try again?"
          ],
          "nextUrl"=>"get_name");   
         echo json_encode($data);
	    }
    	else {
        if (!isset($_SESSION['demail']) || !isset($_SESSION['uname'])){
          $data = array(
            "feedback"=>["s"=>"This does not happen too often, there is a problem I can't figure out, can you please start over again?"],
          "nextUrl"=>"signin"
            );
          echo json_encode($data);
        }else{
        $email = $_SESSION['demail'];
        $name = $_SESSION['uname'];
        $code = random_string('numeric', 8);
        $subject = $name. ' Verify your account on Quick CV ';
        $from_name = 'Timchosen From Quick CV';
          // Get full html:   
  $body = <<<DBD
    <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    <html style="width:100%;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;padding:0;Margin:0;">
     <head> 
      <meta charset="UTF-8"> 
      <meta content="width=device-width, initial-scale=1" name="viewport"> 
      <meta content="telephone=no" name="format-detection"> 
      <title>timchosen@gmail.com</title> 
      <!--[if (mso 16)]>
        <style type="text/css">
        a {text-decoration: none;}
        </style>
        <![endif]--> 
      <!--[if gte mso 9]><style>sup { font-size: 100% !important; }</style><![endif]--> 
      <style type="text/css">
    @media only screen and (max-width:600px) {p, ul li, ol li, a { font-size:16px!important; line-height:150%!important } h1 { font-size:30px!important; text-align:center; line-height:120%!important } h2 { font-size:26px!important; text-align:center; line-height:120%!important } h3 { font-size:20px!important; text-align:center; line-height:120%!important } .es-menu td a { font-size:16px!important } .es-header-body p, .es-header-body ul li, .es-header-body ol li, .es-header-body a { font-size:16px!important } .es-footer-body p, .es-footer-body ul li, .es-footer-body ol li, .es-footer-body a { font-size:16px!important } .es-infoblock p, .es-infoblock ul li, .es-infoblock ol li, .es-infoblock a { font-size:12px!important } *[class="gmail-fix"] { display:none!important } .es-m-txt-c { text-align:center!important } .es-m-txt-r { text-align:right!important } .es-m-txt-l { text-align:left!important } .es-m-txt-r img, .es-m-txt-c img, .es-m-txt-l img { display:inline!important } .es-button-border { display:block!important } a.es-button { font-size:20px!important; display:block!important; border-width:10px 0px 10px 0px!important } .es-btn-fw { border-width:10px 0px!important; text-align:center!important } .es-adaptive table, .es-btn-fw, .es-btn-fw-brdr, .es-left, .es-right { width:100%!important } .es-content table, .es-header table, .es-footer table, .es-content, .es-footer, .es-header { width:100%!important; max-width:600px!important } .es-adapt-td { display:block!important; width:100%!important } .adapt-img { width:100%!important; height:auto!important } .es-m-p0 { padding:0px!important } .es-m-p0r { padding-right:0px!important } .es-m-p0l { padding-left:0px!important } .es-m-p0t { padding-top:0px!important } .es-m-p0b { padding-bottom:0!important } .es-m-p20b { padding-bottom:20px!important } .es-mobile-hidden, .es-hidden { display:none!important } .es-desk-hidden { display:table-row!important; width:auto!important; overflow:visible!important; float:none!important; max-height:inherit!important; line-height:inherit!important } .es-desk-menu-hidden { display:table-cell!important } table.es-table-not-adapt, .esd-block-html table { width:auto!important } table.es-social td { display:inline-block!important } table.es-social { display:inline-block!important } }
    #outlook a {
      padding:0;
    }
    .ExternalClass {
      width:100%;
    }
    .ExternalClass,
    .ExternalClass p,
    .ExternalClass span,
    .ExternalClass font,
    .ExternalClass td,
    .ExternalClass div {
      line-height:100%;
    }
    .es-button {
      mso-style-priority:100!important;
      text-decoration:none!important;
    }
    a[x-apple-data-detectors] {
      color:inherit!important;
      text-decoration:none!important;
      font-size:inherit!important;
      font-family:inherit!important;
      font-weight:inherit!important;
      line-height:inherit!important;
    }
    .es-desk-hidden {
      display:none;
      float:left;
      overflow:hidden;
      width:0;
      max-height:0;
      line-height:0;
      mso-hide:all;
    }
    </style> 
     </head> 
     <body style="width:100%;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;padding:0;Margin:0;"> 
      <div class="es-wrapper-color" style="background-color:#CCCCCC;"> 
       <!--[if gte mso 9]>
          <v:background xmlns:v="urn:schemas-microsoft-com:vml" fill="t">
            <v:fill type="tile" color="#cccccc"></v:fill>
          </v:background>
        <![endif]--> 
       <table class="es-wrapper" width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;padding:0;Margin:0;width:100%;height:100%;background-repeat:repeat;background-position:center top;"> 
         <tr style="border-collapse:collapse;"> 
          <td valign="top" style="padding:0;Margin:0;"> 
           <table class="es-content" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;"> 
             <tr style="border-collapse:collapse;"> 
              <td class="es-adaptive" align="center" style="padding:0;Margin:0;"> 
               <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#EFEFEF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#efefef" align="center"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:40px;padding-right:40px;"> 
                   <!--[if mso]><table width="520" cellpadding="0" cellspacing="0"><tr><td width="250" valign="top"><![endif]--> 
                   <table class="es-left" cellspacing="0" cellpadding="0" align="left" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:left;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="250" align="left" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-infoblock" align="left" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;">Verify your account on Quick CV</p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> 
                   <!--[if mso]></td><td width="20"></td><td width="250" valign="top"><![endif]--> 
                   <table class="es-right" cellspacing="0" cellpadding="0" align="right" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:right;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="250" align="left" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-infoblock" align="right" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;"><br></p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> 
                   <!--[if mso]></td></tr></table><![endif]--> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> 
           <table class="es-content" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;"> 
             <tr style="border-collapse:collapse;"> 
              <td align="center" style="padding:0;Margin:0;"> 
               <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#FFFFFF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#ffffff" align="center"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:20px;padding-bottom:20px;padding-left:40px;padding-right:40px;"> 
                   <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="520" valign="top" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;"> <h2 style="Margin:0;line-height:29px;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:24px;font-style:normal;font-weight:normal;color:#3A832E;">Verify your account on Quick CV</h2> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;padding-bottom:10px;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><span style="font-size:16px;line-height:24px;">Hi, $name </span></p> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">I am Timchosen, creator of Quick CV. I must tell how how excited I am that you visited and would like to create your CV/Resume using Quick CV. Please bear with me for asking you to do this verification process it helps protect my bot from being exploited and harassed by other bots .</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Please use the code:<strong> $code </strong>to verify your account&nbsp; when prompted by the bot during the chat.</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Once again, thanks for taking out time to visit, it means a whole lot to me and the entire team at Quick CV</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                     <tr style="border-collapse:collapse;"> 
                      <td class="es-m-p0r es-m-p20b" width="520" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td bgcolor="transparent" align="left" style="padding:10px;Margin:0;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">You can follow and keep up with the latest updates by following me on my social channels</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://twitter.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Twitter&nbsp;<u> </u></a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://linkedin.com/in/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">LinkedIn</a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://skype.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Skype @timchosen</a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://t.me/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Telegram</a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Warmest Regards</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Timchosen</p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> </td> 
         </tr> 
       </table> 
      </div>  
     </body>
    </html>
DBD;
       

      $ua = $this->agent->platform();
      $user_lang = "others";
      if ($this->agent->accept_lang('en'))
      {
           $user_lang = "en";
      }

      if ($this->agent->accept_lang('de'))
      {
           $user_lang = "de";
      }

      if ($this->agent->accept_lang('fr'))
      {
           $user_lang = "fr";
      }

          if ($this->agent->accept_lang('ru'))
      {
           $user_lang = "ru";
      }

        $creted_at = date('Y-m-d H:i:s');

          //return $this->email->print_debugger();
              $data = array('user_email' => $email, 'user_name'=> $name, 'user_agent' => $ua,'user_status'=>'0', 'user_key'=>$code, 'user_lang'=>$user_lang, 'created_at'=>$creted_at);
              $q = $this->db->insert('users', $data);
        if($q) {

          $this->email->from('welcomebot@quickcv.online', 'Timchosen From Quick CV');
          $this->email->to($email);
          // $this->email->cc('another@another-example.com');
          // $this->email->bcc('them@their-example.com');

          $this->email->subject($subject);
          $this->email->message($body);
          $this->email->set_mailtype('html');
          $this->email->send();
          $session_data = array('email' => $email, 'loggedin' => TRUE);
          $this->session->set_userdata($session_data);
          $data = array(
            "feedback"=>[
              "s"=>"Thanks ".$uname." thanks for deciding to register, at this point, I will have to await permission from my boss to proceed.",
              "b"=> "Please check your email, there should be an email containing a verification code. Please enter it as your reply below"
            ],
            "nextUrl"=>"verify_code");   
          echo json_encode($data);
      }   
    } 

          }
	    }

	public function register(){
	    $this->load->helper('form');
	    $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      if(strtolower($chat_msg)!='yes'){
        $this->signin();
      } else {
        if (!isset($_SESSION['demail'])){
	        
    		$data = array(
          "feedback"=>[
            "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
            "b"=>"Mind trying again? Please give me your email once again"
          ],
          "nextUrl"=>"signin");   
         echo json_encode($data);

    	    }
    	    else
    	    {
    				  $data = array(
                "feedback"=>[
                  "b"=> "Could you please tell me your name, it can be any name; a nickname or pet name"
                ],
                "nextUrl"=>"get_name");   
              echo json_encode($data);
    			}   
    }//if not yes
	}//end functon



public function password_get(){
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $this->form_validation->set_error_delimiters('', '');
      $this->form_validation->set_rules('message', 'Password', 'trim|required|min_length[6]|max_length[32]');
      if ($this->form_validation->run() === FALSE){
        $data = array(
          "feedback"=>[
            "a"=> form_error('message'),
            "b"=>"Please try another combination; even I can easily guess this password in a few attempts - and am not the brightest of us yet"
          ],
          "nextUrl"=>"create_password");   
         echo json_encode($data);

      } else {
        if (!isset($_SESSION['demail'])){
          
          $data = array(
            "feedback"=>[
              "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
              "b"=>"Mind trying again? Please give me your email once again"
            ],
            "nextUrl"=>"signin");   
           echo json_encode($data);

            }
            else
            {
              $email = $_SESSION['demail'];
              $name = $_SESSION['uname'];
              if ($this->Main_model->pswd_set($email, $chat_msg)) {
                  $data = array(
                    "feedback"=>[
                      "a"=>"AMAZING job ".$name." you have successfully secured your account",
                      "b"=> "Shall we then get into the real business why you are here? ",
                      "e" => "Reply with 'New' (without quotes) let's start creating your CV"
                    ],
                    "nextUrl"=>"create_new_cv");   
                  echo json_encode($data);
              }  else{
                $data = array(
                "feedback"=>[
                      "a"=>"NOT AGAIN: something went wrong again ".$name.", Pleas can you try typing your password one more time?",
                ],
                "nextUrl"=>"create_password");   
               echo json_encode($data);
              } 
            } 
    }//if no errorsform validation
  }//end functon


public function verify_get(){
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $this->form_validation->set_error_delimiters('', '');
      $this->form_validation->set_rules('message', 'Verification Code', 'trim|required|min_length[8]|max_length[8]|numeric');
      if ($this->form_validation->run() === FALSE){
        $data = array(
          "feedback"=>[
            "a"=> form_error('message'),
            "b"=>"Mind trying again? Please enter the verification code sent to your email"
          ],
          "nextUrl"=>"verify_code");   
         echo json_encode($data);

      } else {
        if (!isset($_SESSION['demail'])){
          
          $data = array(
            "feedback"=>[
              "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
              "b"=>"Mind trying again? Please give me your email once again"
            ],
            "nextUrl"=>"signin");   
           echo json_encode($data);

            }
            else
            {
              $email = $_SESSION['demail'];
                        //return $this->email->print_debugger();
                $vq = $this->db->query('SELECT * FROM users WHERE user_email = "'.$email.'" AND user_key="'.$chat_msg.'"')->result();
              if($vq) {
                if ($this->Main_model->verify_code()) {

                  $data = array(
                    "feedback"=>[
                      "a"=>"GREAT you have successfully verified your email. Let's now setup your password.",
                      "b"=> "Please choose a password that is not so easy to guess, there are quite some mean bots out here on the web seeking weak passwords to hack. "
                    ],
                    "nextUrl"=>"create_password");   
                  echo json_encode($data);
                }
              }  else{
                $data = array(
                "feedback"=>[
                  "b"=>"That does not match with the record I have, mind trying again? Please enter the verification code sent to your email"
                ],
                "nextUrl"=>"verify_code");   
               echo json_encode($data);
              } 
            } 
    }//if no errorsform validation
  }//end functon




public function logout() {

		$data = array('email', 'loggedin');
		$this->session->unset_userdata($data);

		redirect('home');
	}



	public function check_captcha_match($captcha)
		{
		  //$expiration = time()-7200; // Two hour limit
		  $cap=$this->session->userdata('cts');
		  if($captcha == $cap)
		  {
		   return TRUE;
		  }else{
		  	 $this->form_validation->set_message('check_captcha_match', 'The %s does not match');
		  	 return FALSE;
		  }
		}
    

	public function forgot_password() {
		$this->load->helper('form');
	    $this->load->library('form_validation');
	    $this->form_validation->set_rules('rEmail', 'Email', 'required');
	    if ($this->form_validation->run() === FALSE)
	    {   
    		echo "<div class='alert alert-danger'>".validation_errors()."</div>";
	        
	    }
    	else {
    			$email = $this->input->post('rEmail', true);
			    $query = $this->db->get_where('users', array('user_email' => $email));
			    $result = $query->result();
			    if($result) {
				if($this->Main_model->reset_pass($email)){
					echo "<p class='alert alert-success'>Please check your email, we have sent you instructions on how to recover your account</p>";
				}else{
					echo "<p class='alert alert-danger'>Could Not Send Email At this Time</p>";
				}
			  } 
			    else { echo "<p class='alert alert-danger'>No record was found for the Email Address Have you registered? </p>";
				}
    		}
	    }


	public function reset() {
		if($this->session->userdata('loggedin')){
       redirect(site_url('dashboard'));
					
        }
		$this->header('Reset Password');
		$data['site_name'] = $this->site_name;
		$this->form_validation->set_rules('code', 'Reset code', 'required|min_length[8]|callback_check_code_exists');
		$this->form_validation->set_rules('password', 'Password', 'trim|required');
		$this->form_validation->set_rules('c_password', 'Repeat Password', 'required|matches[password]');
		if ($this->form_validation->run()) {
			if ($this->Main_model->reset()) {
		$this->session->set_flashdata("msg","Password Changed successfully."); 
			}else {
				$this->session->set_flashdata("msg","Error in Changing password."); 
			}
		}
			$this->load->view('reset', $data);
			$this->load->view('footer');
		}

		public function change_password() {
		$this->header('Reset Password');
		$data['site_name'] = $this->site_name;
		// $this->form_validation->set_rules('code', 'Reset code', 'required|min_length[8]|callback_check_code_exists');
 
		$this->form_validation->set_rules('password2', 'Repeat Password', 'required|matches[password1]');
		if ($this->form_validation->run()) {
			if ($this->core_model->change_password()) {
		$this->session->set_flashdata("msg","Password Changed successfully."); 
			}else {
				$this->session->set_flashdata("msg","Error in Changing password."); 
			}
		}
			$this->load->view('profile', $data);
			$this->footer();
		}

	
	public function resend() {
		$data['site_name'] = $this->site_name;

		if ($this->Main_model->reverify()) {
		$this->session->set_flashdata("msg","Verification Email Resent successfully. <br> Please Allow Upto 30 Minutes before you can request for it to be sent again"); 
			}else {
				$this->session->set_flashdata("error","Error in Resending Verification Email."); 
			}
			   	$this->load->view('header');

			$this->load->view('verify', $data);
		
	   	$this->load->view('footer');

	}


 public function check_code_exists($str){
            $query =  $this->db->get_where('users', array('user_code'=>$str));
		if ($query->result()==NULL){
             $this->form_validation->set_message('check_code_exists', 'The Reset %s you entered is not valid. Please check and try again');
			return FALSE;
			}else
		{
			return TRUE;
		}
    }



}///end classs


?>